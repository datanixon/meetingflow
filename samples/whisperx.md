# Audio → transcript with WhisperX (offline, free)

WhisperX (BSD-2, https://github.com/m-bain/whisperX) transcribes audio with
word-level timestamps **and speaker diarization**, fully offline after the first
model download. Use it as MeetingFlow's audio front-end: it produces a
speaker-labeled `.srt` that the **File** intake parses — which means all three
lenses (River/Pulse/Fracture) + LLM-grade server extraction, instead of the
legacy Live path's River-only, online, paid Deepgram stream.

```
audio.wav  --[WhisperX, offline]-->  .srt  --[File mode]-->  extraction  -->  3 lenses
```

## One-time setup

1. **ffmpeg** (Whisper decodes audio through it):
   ```powershell
   winget install Gyan.FFmpeg
   ```
2. **WhisperX**:
   ```powershell
   pip install whisperx
   ```
   (CPU is fine — the script forces `--compute_type int8 --device cpu`. GPU/CUDA is faster if available.)
3. **HuggingFace token** (free, for diarization):
   - Create a *read* token: https://huggingface.co/settings/tokens
   - Accept the model agreement for `speaker-diarization-community-1` on its HF page.
   - Provide it per-shell: `$env:HF_TOKEN = "hf_xxx"` (don't commit it).

## Run

```powershell
$env:HF_TOKEN = "hf_xxx"
./samples/transcribe.ps1 -Audio ./samples/q3-roadmap-sync.wav
```

Options: `-Model tiny|base|small|medium|large-v2|large-v3` (default `small`),
`-MinSpeakers` / `-MaxSpeakers` (default 2..3), `-OutDir` (default `samples`).

## Feed into MeetingFlow

1. Output is `samples/<name>.srt` with `[SPEAKER_00]:` labels — the parser picks
   these up (parseCues colon rule).
2. Load it on **File** mode.
3. In **Speaker Review**, rename `SPEAKER_00`/`SPEAKER_01`/… to real names.
4. Want LLM-grade Pulse/Fracture? Run the extraction server too
   (`npm run server`, with `VITE_EXTRACT_URL=/api/extract`). The source badge
   reads **LLM · server** when it's live.

## Notes

- The bundled `q3-roadmap-sync.wav` has only 2 distinct TTS voices, so diarization
  will likely find 2 speakers, not 3. Use a real recording with 3 human voices
  for a clean 3-speaker test.
- Accuracy/speed tradeoff: `small` is quick on CPU; bump to `medium`/`large-v2`
  for noisy or accented audio.
