# MeetingFlow — Product Requirements Document

## 1. Product Overview

**MeetingFlow** turns a **meeting transcript** into a visual narrative of the
meeting's dynamics. Drop in a transcript file and it extracts three signals —
participation imbalance, topic fixation, and concept divergence — and renders
them through three D3.js visual metaphors (River Delta, Pulse, Fracture Map),
with a post-run summary and click-to-evidence for every flag.

It runs **fully offline with zero configuration** — no backend, no key, no
account. An optional thin extraction service upgrades the Pulse and Fracture
signals from offline heuristics to LLM-grade analysis.

> **Pivot note.** MeetingFlow began as a *live, real-time* facilitation tool. In
> enterprise settings, security and compliance make arbitrary live-audio capture
> impractical, while automated note-takers already produce good diarized
> transcripts. The feasible, higher-value product is to analyze an **existing
> transcript**. The three lenses never consumed raw audio — they consume rich
> semantic tokens — so the valuable missing piece was an **extraction layer** that
> reads a transcript and emits those tokens. That layer is now the heart of the
> product. (Design: `docs/superpowers/specs/2026-06-13-file-intake-extraction-design.md`.)

## 2. Problem Statement

Most meetings fail in ways invisible to participants:

- **Participation imbalance** — two people hold 80% of the floor; volume is
  mistaken for influence.
- **Topic fixation / drift** — the item that matters gets three minutes, the
  tangent gets thirty; nobody notices until the meeting ends without a decision.
- **Concept divergence** — everyone nods at "MVP" but each means something
  different; the meeting ends in false consensus.

These failures are structural and repeat because there is no feedback loop.
MeetingFlow creates one by turning a transcript into trustworthy, evidence-linked
flags across the three dimensions.

## 3. Intake Modes

Three modes coexist behind one visualization pipeline; the user picks one in the
Header.

| Mode | Status | What it does |
|------|--------|--------------|
| **File** (primary) | The product | Load a `.vtt/.srt/.txt/.md` transcript → parse → optional speaker review → extract → replay through the three lenses + overview. |
| **Scenarios** (demo) | Supporting | Hand-authored timelines that exercise all three lenses end-to-end with zero input — the teaching / demo path, used for tests and screenshots. |
| **Live Audio** (legacy) | Limited | Streams diarized speech (Deepgram) to drive **River Delta only**; Pulse and Fracture need topic/concept extraction that raw transcription can't produce. Requires a Deepgram key. |

## 4. The File Pipeline

```
file (.vtt/.srt/.txt/.md)
   → parse  → canonical Utterance[]  (+ synthesized timing when untimed)
   → speaker review (merge / rename / exclude)        [when ≥2 speakers]
   → extract → StreamToken[] (+ evidence)             [heuristic OR LLM]
   → FileSource → existing replay pipeline → 3 lenses + alerts
                                          → static overview summary
```

### 4.1 Intake & parsing (`src/intake/`)

Everything normalizes to a canonical `Utterance` before extraction:

```typescript
interface Utterance {
  index: number;      // order in transcript
  speaker: string;    // diarized label, or 'Unknown'
  text: string;
  startSec?: number;  // present for VTT/SRT; synthesized for plain text
  endSec?: number;
}
```

- `parseCues` — VTT/SRT timed captions (real timestamps, `<v Name>` speaker tags).
- `parseText` — `Speaker: text` lines, blank-line turn breaks, markdown-tolerant.
- `synthesizeTiming` — for untimed input, assigns `startSec` from cumulative word
  count so River and Pulse get a believable timeline. Real timestamps always win.
- Format auto-detected by extension, with content sniffing as a fallback.

### 4.2 Speaker review (`src/intake/`, `SpeakerReview`)

When a transcript has **two or more** detected speakers, a review step runs
**before extraction**:

- `suggestAliases` pre-groups likely-duplicate labels with a conservative
  word-boundary-prefix heuristic ("John" ⊂ "John Smith"); the user accepts,
  edits, or rejects.
- The user can **merge** labels, **rename** the canonical, and **exclude** noise
  speakers (e.g. a notetaker bot).
- `normalizeUtterances` applies the confirmed plan (rename + drop excluded +
  re-index) so River share, turn-taking, and Fracture speaker-fragments run on
  clean identities. Single-speaker transcripts skip the review.

### 4.3 Extraction (`src/extraction/`)

```
Utterance[] → ┬─ River:    heuristic (deterministic, offline, full quality)
              ├─ Pulse:    heuristic (offline, degraded) OR LLM
              └─ Fracture: heuristic (offline, degraded) OR LLM
            → StreamToken[]  (each carrying evidence)
```

- **River** is always a transparent heuristic: speaker share, turn adjacency, and
  cue-phrase matching produce `new` / `build` / `redirect` tokens. An LLM is not
  worth it here.
- **Pulse + Fracture** run through a pluggable **provider**. Offline, the
  `HeuristicExtractor` produces approximate tokens tagged `degraded: true`. With
  the backend configured, a real LLM produces higher-quality tokens (no
  `degraded` tag), chunked with overlap and deduped across windows.
- **Evidence is mandatory.** Every token cites `sourceIndices` + a `quote`;
  uncited tokens are dropped at validation, which kills hallucinated fractures.

### 4.4 Trust UI

The flags are inspectable and honest:

- **Static overview** — a Replay ↔ Overview toggle (File mode). Overview is a
  post-run, cross-lens summary: floor-share leaderboard + verdict, topic
  allocation + fixation flag, alignment score + unresolved fractures. Every row
  is evidence-linked.
- **Evidence drawer** — clicking any flag opens a right-side drawer showing the
  full transcript, scrolled to and highlighting the cited utterance(s).
- **Degraded badge** — a "heuristic — no LLM" badge marks Pulse/Fracture flags
  produced offline, so approximate flags aren't mistaken for LLM-grade.

## 5. The Three Lenses

The lenses are unchanged by the pivot — they consume `StreamToken`s regardless of
source (file, scenario, or live).

### River Delta — Participation & Influence
Exposes whether volume creates influence. Participant swim lanes; contribution
nodes sized by how many others build on them; Bezier links for builds/redirects;
orphaned (un-built-on) nodes greyed. Sidebar: total vs. recent floor share.

### Pulse — Topic Allocation
Shows whether time goes to what matters. Streamgraph (`d3.stackOffsetWiggle` +
`curveBasis`) of topic bands widening/narrowing over time. Sidebar: topic share
%, drift/fixation indicator, degraded badge when heuristic.

### Fracture Map — Concept Divergence
Reveals false agreement. Spatial concept nodes; a concept fractures into per-
speaker fragment rings when speakers use the same term divergently; bridges/
merges/resolutions reconcile them. Sidebar (Alignment Meter): 0–100 alignment
score, per-concept state counts, degraded badge when heuristic.

## 6. Replay & Playback

- **`FileSource`** is a sibling of `ScenarioSource` implementing the same
  `TokenSource` contract: it replays extracted `StreamToken`s on the timeline via
  the existing RAF loop. The pipeline, viz, and alerts can't tell a file from a
  scenario. Its `SourceContext` (participants, topics, concepts) is built from
  extraction rather than hand-authored.
- **Playback controls**: Play / Pause / Stop and speed (0.5× / 1× / 2×).
- **Alerts** fire as transient toasts when thresholds cross (floor dominance,
  topic fixation, alignment drop).

## 7. Optional Extraction Service (`server/`)

A thin `POST /api/extract` endpoint enables LLM-grade Pulse/Fracture while keeping
provider keys out of the browser (compliance) and avoiding CORS.

- **Zero-config default**: with no key it runs a `MockProvider`; the app works
  fully offline without the server at all (heuristic extraction in the client).
- **Claude**: with `ANTHROPIC_API_KEY` set, `ClaudeProvider` extracts via the
  Anthropic SDK structured-output API (model `claude-opus-4-8`). A provider
  factory selects Mock vs Claude from env.
- **Client wiring**: when `VITE_EXTRACT_URL` is set, the File path POSTs the
  transcript (and the speaker-normalization plan) to the endpoint; otherwise it
  falls back to fully-offline heuristic extraction. In dev, a Vite `/api` proxy
  keeps the call same-origin.
- The pipeline reuses the same `src/intake` + `src/extraction` code server-side,
  so offline and remote produce identical-shaped results.

See `server/README.md` for run/env details.

## 8. Data Model

```typescript
// Canonical transcript unit (src/intake/types.ts)
interface Utterance { index; speaker; text; startSec?; endSec?; }

// Speaker-review plan (src/intake/types.ts)
interface SpeakerGroup { canonical: string; members: string[]; }
interface NormalizationPlan { canonicalOf: Record<string,string>; excluded: string[]; }

// Tokens the lenses consume (src/sources/types.ts) — a discriminated union
type StreamToken = RiverToken | PulseToken | FractureToken;
//   RiverToken    { kind:'river';    speaker; type:new|build|redirect; target?; ... }
//   PulseToken    { kind:'pulse';    topic; weight:1|2|3; ... }
//   FractureToken { kind:'fracture'; concept; action:use|fracture|bridge|merge|resolve; fragments?; ... }
// every token also carries: evidence?{ sourceIndices:number[]; quote:string }; degraded?:boolean

// Extraction output (src/extraction/types.ts)
interface ExtractionResult { context: SourceContext; tokens: StreamToken[]; utterances: Utterance[]; }
```

`Participant`, `Topic`, `Concept`, and `Scenario` live in `src/store/types.ts`.

## 9. Technical Architecture

### Stack

| Layer | Technology |
|-------|-----------|
| UI | React 19 + TypeScript |
| Build / test | Vite 8 + Vitest |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) + `var(--shell-*)` CSS custom props |
| Visualizations | D3.js v7 (pure render fns; React owns the container) |
| UI transitions | Framer Motion |
| State | Zustand (single store, feature-sliced) |
| Backend (optional) | Node HTTP + `@anthropic-ai/sdk` + `zod`, run via `tsx` |
| Live audio (legacy) | Deepgram SDK |

### D3 / React pattern
React owns the SVG container; D3 owns everything inside it. Render functions are
pure (`src/viz/d3-*.ts`), taking `(svg, data, config)`. Components are thin
wrappers: `useRef` + `useEffect` + `d3.select(ref)`.

### State
A single Zustand store (`src/store/meetingStore.ts`) holds source/mode, context,
incremental calculator state (participation / topic / concepts), token buffers,
playback, the speaker-review flow (`parseFile` → `confirmExtraction` →
`cancelReview`), and Trust-UI state (`viewMode`, `evidenceFor`, `utterances`).

### File structure
```
src/
├── intake/        parsers, canonical Utterance, timing synth, suggestAliases, normalizeUtterances
├── extraction/    tokenizer, heuristic river/pulse/fracture, provider interface,
│                  MockProvider, extractWithProvider (chunk/validate/dedupe), HeuristicExtractor
├── sources/       TokenSource contract; ScenarioSource, FileSource, LiveAudioSource;
│                  buildFileResult, extractRemote, fileTimeline
├── overview/      pure overview derivations + evidence line mapping
├── engine/        streamingInfluence/Topics/Concepts (incremental calculators), alerts, scenarios
├── store/         Zustand store + types
├── components/    layout, river-delta, pulse, fracture-map, overview, shared
├── viz/           d3-river / d3-stream / d3-fracture / d3-shared + palettes
└── app/           App shell

server/            optional extraction service: index (HTTP), extractHandler,
                   providerFactory, ClaudeProvider, mapModelTokens
```

## 10. Success Criteria

| Criterion | Target |
|-----------|--------|
| **Clone-and-go** | `npm run dev` analyzes a transcript with zero config (offline heuristic), no key/backend. |
| **3-second gut check** | A first-time viewer can distinguish a healthy vs. broken meeting within seconds of a lens or the overview. |
| **Trust** | Every flag is evidence-linked — one click shows the exact transcript line(s) behind it. |
| **Honest degradation** | Offline Pulse/Fracture flags are clearly badged "heuristic — no LLM"; the LLM is an upgrade, not a hard dependency. |
| **Clean identities** | Speaker merge/exclude is applied before extraction, so floor share and fractures reflect real people. |
| **Source parity** | File, Scenario, and Live sources flow through one pipeline; the lenses can't tell them apart. |

## 11. Out of Scope / Future

- Structured-JSON vendor adapters (Otter / Fireflies / Granola / AssemblyAI).
- Video/audio intake (ASR + diarization) as a first-class file type.
- Persisted speaker directory across files; phonetic alias matching ("Bob"/"Robert").
- Saved sessions / longitudinal comparison; PDF/CSV export.
- Mobile/tablet layouts (currently 1024px+); pattern-based colorblind alternatives.

---

*The transcript-analysis pivot was delivered as eight sequenced plans; specs and
implementation plans live in `docs/superpowers/`. See `docs/superpowers/HANDOFF.md`
for status and `CLAUDE.md` for build conventions.*
