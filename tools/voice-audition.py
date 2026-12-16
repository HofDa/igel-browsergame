"""Offline German cast audition. Run piper, chat, qwen separately to bound memory.
See tools/voice-audition.md for setup. Run from the repository root.
"""
from pathlib import Path
import argparse
import hashlib
import os
import sys
import wave

def background_mode():
    # Set limits before importing numerical libraries or starting worker pools.
    if hasattr(os, "nice"):
        os.nice(10)
    if hasattr(os, "sched_getaffinity"):
        os.sched_setaffinity(0, {min(os.sched_getaffinity(0))})
    for key in ("OMP_NUM_THREADS", "MKL_NUM_THREADS", "OPENBLAS_NUM_THREADS", "NUMBA_NUM_THREADS"):
        os.environ[key] = "1"
    os.environ["TOKENIZERS_PARALLELISM"] = "false"
    os.environ.setdefault("HF_HUB_OFFLINE", "1")


cache = Path.home() / ".cache/igel-cast"
out = Path("exports/voice-audition")
out.mkdir(parents=True, exist_ok=True)
lines = [
    ("toni", "Pippa, hast du meinen Apfel gesehen?"),
    ("pippa", "Den roten? Mit dem kleinen Wurm drin?"),
    ("toni", "Ja, genau den! Wo ist er?"),
    ("pippa", "Der Wurm? Der ist weg. Ich hab nur den Apfel gegessen!"),
]
cast = {"toni": "thorsten-high", "pippa": "kerstin-medium"}
refs = {
    "toni": "Guten Morgen, Pippa! Ich habe heute etwas ganz Besonderes im Garten gefunden.",
    "pippa": "Oh, wie schön! Zeig mal her. Vielleicht kann ich dir ja helfen.",
}


def reference(role):
    return out / f"ref-{role}.wav"


def piper():
    from piper_tts import PiperVoice
    voices = {}

    def generate(role, text, path):
        if role not in voices:
            voices[role] = PiperVoice.load(str(cache / f"piper/de_DE-{cast[role]}.onnx"))
        with wave.open(str(path), "wb") as wav:
            voices[role].synthesize_wav(text, wav)
    return generate


def chatterbox():
    import numpy as np
    import soundfile as sf
    import onnxruntime as ort
    from tokenizers import Tokenizer
    from scipy.signal import resample_poly
    root = cache / "chat"
    tokenizer = Tokenizer.from_file(str(root / "tokenizer.json"))
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 1
    opts.inter_op_num_threads = 1
    opts.enable_cpu_mem_arena = False

    def load(name):
        return ort.InferenceSession(str(root / f"onnx/{name}.onnx"), opts, providers=["CPUExecutionProvider"])

    encoder = load("speech_encoder")
    voices = {}
    for role in cast:
        x, sr = sf.read(reference(role), dtype="float32")
        voices[role] = encoder.run(None, {"audio_values": resample_poly(x, 24000, sr)[None, :]})
    del encoder
    embed, model = load("embed_tokens"), load("language_model_q4")
    decoder = load("conditional_decoder")

    def generate(role, text, exaggeration=0.6):
        rng = np.random.default_rng(42)
        condition, prefix, speaker, features = voices[role]
        ids = np.array([tokenizer.encode("[de]" + text).ids], dtype=np.int64)
        positions = np.where(ids >= 6561, 0, np.arange(ids.size)[None, :] - 1)
        history = [6561]
        keys = [x.name for x in model.get_inputs() if x.name.startswith("past_key_values.")]
        past = [np.empty((1, 16, 0, 64), np.float32)] * len(keys)
        length = 0
        for n in range(180):
            embeddings = embed.run(None, dict(input_ids=ids, position_ids=positions,
                                               exaggeration=np.array([exaggeration], np.float32)))[0]
            if n == 0:
                embeddings = np.concatenate([condition, embeddings], axis=1)
            length += embeddings.shape[1]
            logits, *past = model.run(None, dict(inputs_embeds=embeddings,
                attention_mask=np.ones((1, length), np.int64), **dict(zip(keys, past))))
            scores = logits[0, -1]
            repeated = scores[history]
            scores[history] = np.where(repeated < 0, repeated * 1.2, repeated / 1.2)
            # A small amount of variation prevents greedy decoding from looping.
            if role == "pippa" or exaggeration < 0.6:
                top = np.argpartition(scores, -32)[-32:]
                weights = np.exp((scores[top] - scores.max()) / 0.75)
                token = int(rng.choice(top, p=weights / weights.sum()))
            else:
                token = int(scores.argmax())
            if token == 6562:
                break
            history.append(token)
            ids, positions = np.array([[token]]), np.array([[n + 1]])
        else:
            if exaggeration > 0.4:
                return generate(role, text, 0.4)
            if exaggeration > 0.2:
                return generate(role, text, 0.2)
            raise RuntimeError(f"No stop token for {text}")
        speech = np.concatenate([prefix, np.array([history[1:]])], axis=1)
        audio = decoder.run(None, dict(speech_tokens=speech, speaker_embeddings=speaker,
                                       speaker_features=features))[0]
        return audio.flatten(), 24000

    return generate


def qwen():
    import torch
    from qwen_tts import Qwen3TTSModel
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(42)
    model = Qwen3TTSModel.from_pretrained(str(cache / "qwen"), device_map="cpu",
                                        dtype=torch.float32, attn_implementation="eager")
    prompts = {}
    def generate(role, text):
        if role not in prompts:
            prompts[role] = model.create_voice_clone_prompt(ref_audio=str(reference(role)), ref_text=refs[role])
        audio, sr = model.generate_voice_clone(text=text, language="German",
            voice_clone_prompt=prompts[role], max_new_tokens=140, temperature=0.75)
        return audio[0], sr
    return generate


def jobs(engine, indices):
    if engine == "piper" and not indices:
        for role, text in refs.items():
            yield reference(role), role, text
    for i, (role, text) in enumerate(lines):
        if not indices or i in indices:
            yield out / f"{engine}-{i}.wav", role, text


def fingerprint(engine, role, text):
    # Bump the recipe version when changing model weights or sampling settings.
    key = hashlib.sha256(repr((1, engine, role, text, cast[role])).encode())
    if engine != "piper":
        key.update(refs[role].encode())
        key.update(reference(role).read_bytes())
    return key.hexdigest()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("engine", choices=["piper", "chat", "qwen"])
    parser.add_argument("indices", nargs="*", type=int)
    parser.add_argument("--force", action="store_true", help="Regenerate selected takes")
    args = parser.parse_args()
    if any(i < 0 or i >= len(lines) for i in args.indices):
        parser.error("Line index out of range")
    background_mode()
    engine = args.engine
    render = None
    for path, role, text in jobs(engine, args.indices):
        stamp = path.with_suffix(".sha256")
        digest = fingerprint(engine, role, text)
        if not args.force and path.is_file() and stamp.is_file() and stamp.read_text().strip() == digest:
            print("Reusing", path)
            continue
        if render is None:
            render = {"piper": piper, "chat": chatterbox, "qwen": qwen}[engine]()
        print(engine, role, text, flush=True)
        temp = path.with_suffix(".tmp.wav")
        if engine == "piper":
            render(role, text, temp)
        else:
            import soundfile as sf
            samples, rate = render(role, text)
            sf.write(temp, samples, rate)
        temp.replace(path)
        stamp.write_text(digest + "\n")


if __name__ == "__main__":
    main()
