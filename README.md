# MeetingFlow

A meeting-transcript analyzer: drop in a `.vtt/.srt/.txt/.md` transcript and it extracts who holds the floor, where attention goes, and when a team's language is drifting apart — rendered through three D3 lenses plus a post-run summary with click-to-evidence on every flag. Runs fully offline with zero config; an optional thin backend upgrades the analysis to LLM-grade. (Scripted scenarios and live audio are supporting modes behind the same pipeline.)

## Deployed

**[meetingflow.thetruthlayer.dev](https://meetingflow.thetruthlayer.dev)**, live since 2026-10-06. Static, offline only.
Scenarios and File work; Live Audio is local only. Deploy record: [`docs/DEPLOY.md`](docs/DEPLOY.md).

![The River Delta lens on the Quarterly Review demo scenario, with the transcript beside it](feature-log/assets/01-river-delta.png)

![The evidence drawer open on a flag, showing the transcript lines it cites](feature-log/assets/05-evidence-drawer.png)

## What it demonstrates

**Transcript → semantic tokens → visualization.** A transcript is parsed to a
canonical `Utterance[]`, then an extraction layer (`src/extraction/`) emits the
rich tokens the lenses consume: River is a transparent offline heuristic; Pulse
and Fracture are heuristic offline or LLM-grade via a pluggable provider. Every
token cites its source utterance(s), so flags are inspectable, not opaque.

**An evidence-linked trust model.** A post-run overview summarizes all three
lenses; clicking any flag opens a drawer showing the exact cited transcript
lines. Offline Pulse/Fracture flags are badged "heuristic — no LLM" so
approximate results aren't mistaken for LLM-grade.

**Speaker normalization before analysis.** A pre-extraction review merges
duplicate speaker labels, renames the canonical, and excludes noise speakers, so
floor share and concept fractures run on clean identities.

**One pipeline, interchangeable sources.** File, Scenario, and Live Audio sources
all implement a common `TokenSource` interface; each lens renders from
incrementally computed calculator state (`src/engine/streaming*.ts`) — no
replaying history per frame. Toast alerts fire on threshold crossings (floor
dominance, topic fixation, alignment drop).

**React/D3 integration done cleanly.** React owns every container; D3 owns the
SVG internals. Visualization components are thin wrappers (ref + effect); all D3
rendering lives in pure functions in `src/viz/` taking an SVG selection, data,
and config.

**Graceful degradation.** Zero config, no key, no backend: `npm run dev` analyzes
a transcript offline. The LLM backend and live-audio (Deepgram, River-only) modes
are optional upgrades layered on top.

## The three lenses

- **River Delta** — participation and influence as swim lanes
- **Pulse** — topic attention allocation as a streamgraph
- **Fracture Map** — concept divergence: when people use the same word to mean different things

## Standalone simulators

Each lens started as a self-contained, zero-build HTML prototype — open the file in a browser, no install:

- [`meeting-river-delta.html`](meeting-river-delta.html) — participation swim lanes with simulated meeting data
- [`meeting-ambient-awareness.html`](meeting-ambient-awareness.html) — topic-allocation streamgraph
- [`meeting-divergence-detection.html`](meeting-divergence-detection.html) — concept divergence detection

## Quickstart

```sh
git clone https://github.com/datanixon/meetingflow.git
cd meetingflow
npm ci
npm run dev
```

Open http://localhost:5173/. In **File** mode, load a transcript (try
`public/sample-meeting.txt` or `public/sample-dupe-speakers.txt`) — it works
immediately, offline, no key. **Scenarios** mode runs scripted demos with zero
input.

Run the tests with `npm test`.

For Live Audio mode (legacy, River Delta only), copy `.env.example` to `.env.local` and add a Deepgram API key as `VITE_DEEPGRAM_API_KEY`. Pulse and Fracture Map need topic and concept extraction that raw transcription can't produce, so use File or Scenarios mode for those. On the deployed site this mode renders disabled with a note, because the key would ship in the client bundle.

For **LLM-grade File mode** (optional), run the extraction server alongside the
dev server and point the client at it:

```sh
# terminal 1 — extraction service (offline MockProvider with no key; Claude with one)
npm run server

# terminal 2 — app, told to use the same-origin proxy
echo 'VITE_EXTRACT_URL=/api/extract' >> .env.local
npm run dev
```

Without `VITE_EXTRACT_URL`, File mode extracts fully offline (heuristic Pulse/
Fracture). See `server/README.md` for the service details.

## Architecture

```
src/
  intake/           parsers, canonical Utterance, timing synth, suggestAliases, normalizeUtterances
  extraction/       heuristic river/pulse/fracture, provider interface, MockProvider,
                    extractWithProvider (chunk/validate/dedupe), HeuristicExtractor
  sources/          TokenSource interface; ScenarioSource, FileSource, LiveAudioSource;
                    buildFileResult, extractRemote
  overview/         pure overview derivations + evidence line mapping
  engine/           streamingInfluence, streamingTopics, streamingConcepts, alerts
  store/            Zustand store + types
  components/       layout, river-delta, pulse, fracture-map, overview, shared
  viz/              d3-river, d3-stream, d3-fracture renderers + palettes
server/             optional /api/extract service: HTTP entry, handler, providerFactory, ClaudeProvider
```

Stack: React 19, TypeScript, Vite, D3 v7, Tailwind CSS v4, Zustand, Framer Motion (UI transitions only). Optional backend: Node HTTP + `@anthropic-ai/sdk` + `zod`. Live audio: Deepgram SDK.

## How this was built

This project was built with an AI coding agent from a written spec. Both artifacts ship in the repo:

- [`PRD.md`](PRD.md) — the product requirements document
- [`meetingflow-claude-code-prompt.md`](meetingflow-claude-code-prompt.md) — the build prompt: file structure, build sequence, and conventions the agent followed

## Maintenance

Personal portfolio project, maintained on a best-effort basis. Issues and PRs are welcome but responses may be slow.

## License

MIT — see [LICENSE](LICENSE).
