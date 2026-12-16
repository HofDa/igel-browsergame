"""Read a batch of German dialogue from stdin and cache dry Qwen takes."""
import json
import runpy
import sys
from pathlib import Path

voice = runpy.run_path(str(Path(__file__).with_name("voice-audition.py")))
voice["background_mode"]()
import soundfile as sf

directory = voice["cache"] / "dialogue"
directory.mkdir(exist_ok=True)
generate = None
for line in json.load(sys.stdin):
    role, text = line["role"], line["text"]
    key = voice["fingerprint"]("qwen", role, text)
    path = directory / (key + ".wav")
    if not path.exists():
        for take, speaker, phrase in voice["jobs"]("qwen", []):
            stamp = take.with_suffix(".sha256")
            if take.exists() and stamp.exists() and stamp.read_text().strip() == key:
                path = take
                break
        else:
            if generate is None:
                generate = voice["qwen"]()
            samples, rate = generate(role, text)
            temp = path.with_suffix(".tmp.wav")
            sf.write(temp, samples, rate)
            temp.replace(path)
    print("TAKE " + str(path), flush=True)
