# German dialogue audition

Run these commands from the game root. The models live outside the game in
`~/.cache/igel-cast`. No inference service is required. Model downloads take
about 4.5 GB plus Python packages. Use separate processes to limit memory use.

```bash
cast="$HOME/.cache/igel-cast"
uv venv --python 3.12 "$cast/env"
source "$cast/env/bin/activate"
uv pip install torch==2.8.0 torchaudio==2.8.0 --index-url https://download.pytorch.org/whl/cpu
uv pip install qwen-tts onnxruntime piper-tts
hf download Qwen/Qwen3-TTS-12Hz-0.6B-Base --revision 5d83992436eae1d760afd27aff78a71d676296fc --local-dir "$cast/qwen"
hf download onnx-community/chatterbox-multilingual-ONNX --revision 452d3f434aa592098f1eedac9099f33642ab2da5 --local-dir "$cast/chat" --include 'tokenizer*' 'onnx/language_model_q4.onnx*' 'onnx/embed_tokens*' 'onnx/conditional_decoder*' 'onnx/speech_encoder*'
mkdir -p "$cast/piper"
for voice in thorsten/high kerstin/medium; do
  for ext in onnx onnx.json; do
    file="de_DE-${voice/\//-}.$ext"
    curl -fsSL "https://huggingface.co/rhasspy/piper-voices/resolve/58a8b9408e89ae616f72cdef2df05ebce43aa58d/de/de_DE/$voice/$file" -o "$cast/piper/$file"
  done
done
```

Generate the Piper reference clips first. Edit the four lines in
`tools/voice-audition.py` to audition another scene.

```bash
source "$HOME/.cache/igel-cast/env/bin/activate"
python tools/voice-audition.py piper
python tools/voice-audition.py chat
python tools/voice-audition.py qwen
node tools/mix-voice-audition.mjs piper chat qwen
```

Listen in `exports/voice-audition`. Each numbered WAV is one generated line.
The dry mixes include the game's voice cleanup. The animal mixes add the
hedgehog and mouse presets at 80% and 62% intensity. The same turn gaps
apply to all three mixes, so this tests delivery and voice character,
not automatic dialogue timing. These audition clips are separate from game assets.

## Background rendering

On Linux the Python renderer uses one logical CPU and lowers its scheduling
priority. New lines can take longer. Matching WAVs and their adjacent
`.sha256` files are reused before the model loads. Changes to dialogue or
the reference audio invalidate the affected lines. Keep the sidecars when
moving takes. After changing model weights or generation settings, use
`--force` to replace the selected takes.

```bash
# Render only changed lines, then apply the game effects.
python tools/voice-audition.py qwen
node tools/mix-voice-audition.mjs qwen

# Request a new render of the second line only.
python tools/voice-audition.py qwen 1 --force
```

For changes to animal effects alone, run just the mixer.
