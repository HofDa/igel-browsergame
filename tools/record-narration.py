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
# Model, duration, pitch/speed and, for multi-speaker models, the speaker.
# Elon Maus is brisk and high; Dalai Lahm is slow; Adi Dax and the Kuhdashians are sleepy.
cast = {
    "thorsten": ("thorsten-high", 0.98, 1.0),
    "kerstin": ("kerstin-medium", 0.98, 1.0),
    "rosi": ("eva_k-x_low", 0.96, 1.04),
    "buddel": ("thorsten_emotional-medium", 1.04, 0.85, "neutral"),
    "katzy": ("kerstin-low", 1.02, 0.97),
    "spatz": ("eva_k-x_low", 0.9, 1.22),
    "dalai": ("ramona-low", 1.4, 0.9),
    "elon": ("kerstin-low", 1.0, 1.18),
    "fledi": ("eva_k-x_low", 0.94, 1.26),
    "salamandra": ("ramona-low", 1.22, 0.92),
    "klaeff": ("thorsten_emotional-medium", 0.96, 0.94, "neutral"),
    "hennifer": ("kerstin-low", 0.95, 1.08),
    "falter": ("ramona-low", 1.14, 1.0),
    "herbert": ("thorsten_emotional-medium", 1.16, 0.88, "sleepy"),
    "adi": ("thorsten_emotional-medium", 1.12, 0.86, "sleepy"),
    "pop": ("karlsson-low", 1.02, 1.1),
    "murmel": ("karlsson-low", 0.92, 1.2),
    "rabe": ("thorsten_emotional-medium", 1.04, 0.82, "neutral"),
    "grab": ("karlsson-low", 1.04, 1.02),
    "kuh": ("thorsten_emotional-medium", 1.25, 0.86, "sleepy"),
    "echsl": ("karlsson-low", 1.24, 0.9),
    "hasi": ("kerstin-low", 0.96, 1.06),
    "bunny": ("karlsson-low", 0.95, 1.12),
    "eichhoerner": ("karlsson-low", 0.9, 1.18),
    "spinner": ("thorsten_emotional-medium", 0.96, 1.04, "neutral"),
    # Rehhanna is slow, low and unbothered; Sau'l Goodman talks fast, like a man who bills by the minute.
    "rehhanna": ("ramona-low", 1.08, 0.95),
    "saul": ("thorsten_emotional-medium", 0.86, 0.95, "amused"),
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
    model, length, pitch, *who = cast[role]
    speaker = voice(model)
    settings = SynthesisConfig(length_scale=length, noise_scale=0.55 if role == "thorsten" else 0.5,
                               noise_w_scale=0.65 if role == "thorsten" else 0.333,
                               speaker_id=speaker.config.speaker_id_map[who[0]] if who else None)
    spoken = text.replace("„", "").replace("“", "").replace("‚", "").replace("‘", "").replace("…", ".").replace(" – ", ", ").replace("Waal", "Wahl")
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


# "1/2" and "2/2" as a second argument split the work between two processes.
part, parts = map(int, (sys.argv[2] if len(sys.argv) > 2 else "1/1").split("/"))
for name, turns in list(json.load(sys.stdin).items())[part - 1::parts]:
    if not re.fullmatch(r"(zeilen/)?[a-f0-9]{8}\.mp3", name):
        raise ValueError(f"Invalid narration filename: {name}")
    for narrator, directory in [("thorsten", folder), ("kerstin", folder / "kerstin")]:
        # A line by one of the animals sounds the same with either narrator.
        if name.startswith("zeilen/") and narrator == "kerstin" and turns[0][0] != "narrator":
            continue
        target = directory / name
        if target.exists():
            continue
        target.parent.mkdir(exist_ok=True, parents=True)
        data = record(turns, narrator)
        target.write_bytes(data)
        print(target, len(data), flush=True)
