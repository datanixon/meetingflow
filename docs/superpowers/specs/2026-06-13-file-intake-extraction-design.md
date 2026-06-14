# File Intake & Extraction Engine — Design

**Date:** 2026-06-13
**Status:** Approved (design), pending implementation plan
**Topic:** Pivot MeetingFlow from live-audio intake to file-driven transcript analysis

## Motivation

The original premise — run MeetingFlow live during a meeting — is a stretch on
enterprise tech, where security and compliance block arbitrary live audio capture
unless built in-house. Meanwhile, automated meeting summary / note-taking tools
already produce good transcripts with speaker diarization.

The feasible, higher-value product: accept an existing **transcript** (text,
markdown, or timed captions) and turn it into the three lenses' flags — floor
dominance, topic fixation, concept divergence.

Key realization from the codebase: the lenses don't consume raw transcript. They
consume **rich semantic tokens** (river `new/build/redirect` + target, pulse
`topic+weight`, fracture `concept+action+meaning`). The current live-audio path
only ever drove **River**; Pulse and Fracture were always hand-authored scenario
annotations. So the missing, valuable piece is not the intake format — it is an
**extraction layer** that reads a transcript and emits those semantic tokens.

## Decisions (locked during brainstorming)

| Decision | Choice |
|---|---|
| Primary goal | Real working tool — trustworthy flags on real transcripts |
| Extraction approach | Hybrid: heuristic River, LLM for Pulse + Fracture |
| LLM location | Pluggable provider (Claude / Azure / Bedrock / local) |
| Intake formats (v1) | VTT/SRT timed captions + plain text/markdown |
| Deferred intake | Structured JSON adapters, video/audio (ASR+diarization) |
| Playback model | Both: replay (default) + static overview |
| Trust model | Evidence-linked — every flag cites source utterance(s) + quote |
| Runtime | Thin server-side extraction endpoint (one serverless function) |
| Default dev experience | No-LLM offline fallback — clone-and-go, no backend/key |

## Architecture

### Data flow

```
file → parser → canonical Utterance[] → extraction → StreamToken[] (+evidence)
     → [replay via FileSource]  ──→ existing pipeline → 3 lenses + alerts
     → [static overview]        ──→ final-state summary view
```

### Why a thin backend

The current app is a pure static SPA. Pluggable provider + compliance requires
keeping provider keys out of the browser and avoiding CORS to Bedrock/Azure/local
endpoints. Extraction therefore runs server-side via a thin endpoint
(`POST transcript → tokens`). Repo gains a small backend — targeted as one
serverless function so hosting stays cheap. Pure-client BYOK was explicitly
rejected: it exposes keys in the browser and weakens the compliance story.

The backend is **optional**: without it the app falls back to offline heuristic
extraction (see below), so `npm run dev` works with zero config. The serverless
function is only needed to enable LLM-grade Pulse/Fracture.

### Unit boundaries (each independently testable)

- `parsers/` — format → canonical `Utterance[]`
- `extraction/` — canonical → tokens; heuristic River + LLM Pulse/Fracture; provider interface
- `FileSource` — sibling of `ScenarioSource`, replays extracted tokens (pipeline untouched)
- `overview/` — static final-state view
- intake UI + loading/error states

## Canonical model & parsers

Everything normalizes before extraction:

```ts
interface Utterance {
  index: number;        // order in transcript
  speaker: string;      // diarized label, or 'Unknown'
  text: string;
  startSec?: number;    // present for VTT/SRT, absent for plain text
  endSec?: number;
}
```

Parsers (pure, `string → Utterance[]`, independently tested):

- `parseVtt` / `parseSrt` — real timestamps + cue speaker tags (`<v Name>`). Best River signal.
- `parseText` — `Speaker: text` lines, blank-line turn breaks, markdown headers tolerated. No timestamps.

**Timing synthesis** (untimed input): assign `startSec` from cumulative word
count × words-per-second constant, so River and Pulse have a believable timeline.
Real timestamps always win when present.

**Speaker normalization**: trim, case-fold for matching, collapse
"John Smith" / "John" via a simple alias pass. Surfaced for user correction.

## Extraction engine

```
Utterance[] → ┬─ River:    heuristic (no LLM)
              ├─ Pulse:    LLM
              └─ Fracture: LLM
            → StreamToken[] each carrying evidence
```

### River — heuristic, deterministic, offline

- Speaker share, turn-taking, interruption derived from timing/order — mechanical.
- `new` / `build` / `redirect`: rules over turn adjacency + light cue-phrase
  matching ("building on", "actually, no", "let's switch"). Target = prior
  speaker in thread. Imperfect but transparent and free; LLM not worth it here.

### Pulse + Fracture — LLM via pluggable provider

- Backend sends utterances (chunked for long meetings — sliding window with
  overlap so context survives chunk borders) and gets **structured output**
  matching the existing `PulseToken` / `FractureToken` schemas.
- **Evidence mandatory in schema**: every token cites `sourceIndices: number[]`
  + a `quote`. A token with no citation is dropped at validation — kills
  hallucinated fractures.
- Fracture: model must point to ≥2 utterances where the same concept carries
  divergent meaning, or the token is discarded.

### Provider interface

```ts
interface ExtractionProvider {
  extract(chunk: Utterance[], kinds: ('pulse'|'fracture')[]): Promise<StreamToken[]>;
}
```

Implementations: `HeuristicProvider` (default, offline), Claude, Azure OpenAI,
Bedrock, local HTTP. LLM implementations selected by server env config. Backend
validates + merges chunks, dedupes concepts across windows, returns the assembled
token timeline.

### No-LLM offline fallback (default)

The app runs fully offline with **no backend and no key** — preserves
clone-and-go (`npm run dev`). When no LLM provider is configured, extraction uses
`HeuristicProvider`:

- **River**: full quality — already heuristic, no change.
- **Pulse**: topic spans + weight via keyword / term-frequency clustering over
  utterances. Crude but functional.
- **Fracture**: weak by nature — same noun used by different speakers in
  divergent contexts via co-occurrence signals. Acknowledged low quality.

Heuristic Pulse/Fracture tokens are tagged `degraded: true` and rendered with a
visible "heuristic — no LLM" badge, so users know the flags are approximate.
The LLM backend is a quality upgrade layered on top, not a hard dependency.
Heuristic providers still emit evidence (`sourceIndices` + `quote`) from the
utterances that triggered them, so the trust model holds in both modes.

### Token schema additions (additive — scenarios still work)

```ts
evidence?: { sourceIndices: number[]; quote: string };
confidence?: number;   // model-reported, used to dim weak flags
degraded?: boolean;    // true when produced by HeuristicProvider (no LLM)
```

## Replay & static overview

### FileSource

Sibling of `ScenarioSource`, implements the same `TokenSource` contract. Takes
extracted `StreamToken[]` (already timestamped from real or synthesized timing),
orders them, emits on the timeline via the existing RAF loop. Pipeline, viz,
alerts, playback controls untouched — they can't tell a file from a scenario.

Difference: `start()` emits a `SourceContext` built from extraction (participants
from speakers, topics/concepts from LLM output) instead of hand-authored metadata.

### Static overview (new view)

Reads final calculator state (`ParticipationState` / `TopicState` /
`ConceptsState`) after a full run:

- Floor-share leaderboard + imbalance verdict (River)
- Topic time-allocation bars + dominant/fixation flag (Pulse)
- Concept alignment score + list of unresolved fractures (Fracture)
- Every line evidence-linked — click → jump to the quote.

Toggle: Replay (default) ↔ Overview. Overview = "run to end, show summary."

## Intake UI & states

- **Intake**: extend `FilePicker` — drag/drop or browse `.vtt/.srt/.txt/.md`.
  Format auto-detected by extension + sniff. Three sources coexist: Scenarios,
  File, Live Audio.
- **Async states**: `parsing → extracting (n/m chunks) → ready | error`.
  Progress bar, never a frozen UI.
- **Errors surfaced, not swallowed**: unparseable file, provider failure,
  empty/no-speaker transcript each get a distinct message + recovery (re-pick,
  retry, or fall back to heuristic extraction if LLM unavailable).
- **Degraded badge**: when running on `HeuristicProvider`, Pulse/Fracture show a
  "heuristic — no LLM" badge so approximate flags aren't mistaken for LLM-grade.
- **Evidence affordance**: clicking any flag opens a transcript drawer scrolled
  to the cited utterance(s), quote highlighted.
- **Speaker review**: after parse, show detected speakers + alias merges; let
  user fix before extraction runs.

## Testing

- **Parsers**: fixture files (real Zoom VTT, Teams SRT, plain md) → asserted
  `Utterance[]`. Pure, fast, no network.
- **River heuristic**: deterministic — unit-test classification + share math on
  fixed transcripts.
- **Extraction/provider**: mock `ExtractionProvider`; assert chunking, overlap
  dedupe, evidence-validation drops uncited tokens, schema conformance. No live
  LLM in tests.
- **HeuristicProvider**: deterministic — unit-test offline Pulse/Fracture output
  + `degraded` tagging on fixed transcripts. Doubles as the default CI path
  (no network).
- **FileSource**: same suite shape as ScenarioSource — ordering, emit timing, context.
- **Overview**: final-state snapshots from canned token timelines.
- **Manual**: one curated real transcript per scenario (dominance / fixation /
  divergence) as the demo + smoke check.

## Out of scope (v1)

- Structured-JSON vendor adapters (Otter/Fireflies/Granola/AssemblyAI)
- Video/audio intake (ASR + diarization) — future sub-project
- Live-audio path stays as-is; not removed
