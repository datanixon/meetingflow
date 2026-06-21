# Test samples

Same meeting ("Q3 Roadmap Sync" — Maya/PM, Dev/Eng, Priya/Design) in every
input format MeetingFlow accepts. The dialogue diverges on *performance vs.
mobile redesign*, then converges on a split of ownership — so River (turn-taking),
Pulse (topic shift), and Fracture (concept divergence→merge) all have signal.

## Transcript files (File mode — fully offline)

| File | Format | Speaker syntax exercised |
|------|--------|--------------------------|
| `q3-roadmap-sync.vtt` | WebVTT | `<v Name>` voice tags |
| `q3-roadmap-sync.srt` | SubRip | `Name:` colon prefix |
| `q3-roadmap-sync.txt` | Plain text | `Name:` lines, timing synthesized |
| `q3-roadmap-sync.md` | Markdown | `Name:` lines; `#` headers + `>` quotes ignored |

Drop any of these on the **File** intake. `.txt`/`.md` have no real timestamps,
so the pipeline synthesizes timing (`synthesizeTiming.ts`).

## Audio file (Live mode — legacy, River only)

`q3-roadmap-sync.wav` — the same script spoken via Windows SAPI (2 system
voices: Zira=Maya/Priya, David=Dev).

Requirements / caveats:
- Needs `VITE_DEEPGRAM_API_KEY` in `.env.local` (online, paid) — Live mode hits Deepgram.
- River Delta only; Pulse/Fracture stay locked for audio sources.
- Diarization is acoustic: only 2 distinct voices exist, so Maya and Priya
  (both Zira, pitch-separated) may be merged into one speaker. Good enough to
  smoke-test the audio path, not a clean 3-speaker test.
- Any browser-playable audio works (`mp3`/`wav`/`m4a`/`ogg`/`webm`); this one is WAV.

## Regenerating the audio

```powershell
# from repo root — rebuilds q3-roadmap-sync.wav from the dialogue
# (script lives in the chat history; voices: Microsoft Zira/David Desktop)
```
