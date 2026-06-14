# MeetingFlow

A real-time meeting dynamics visualizer: it streams diarized speech tokens — from live audio or scripted scenarios — into three D3 lenses that show who holds the floor, where attention is going, and when a team's language is drifting apart.

<!-- TODO(justin): replace this block with a screenshot or short GIF of the
     Combined "Quarterly Review" scenario playing — all three lenses live. -->
> *Screenshot coming soon.*

## What it demonstrates

**React/D3 integration done cleanly.** React owns every container; D3 owns the SVG internals. Visualization components are thin wrappers (ref + effect), and all D3 rendering lives in pure functions in `src/viz/` that take an SVG selection, data, and config. Neither library fights the other for the DOM.

**Live diarized transcription feeding real-time visualization.** In Live Audio mode, multi-speaker audio streams to Deepgram over a websocket, and diarized tokens drive the River Delta lens as they arrive.

**A streaming token pipeline.** One rendering pipeline, two interchangeable token sources behind a common `TokenSource` interface. Each lens subscribes to its own token kind and renders from incrementally computed calculator state (`src/engine/streaming*.ts`) — no replaying history on every frame. Toast alerts fire when thresholds are crossed (floor dominance, topic fixation, alignment drop).

**Graceful degradation.** Without an API key the app runs fully offline in Scenarios mode: scripted timelines exercise all three lenses end-to-end, so the whole pipeline is demoable with zero external dependencies.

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

Open http://localhost:5173/. Scenarios mode works immediately, no key required.

For Live Audio mode, copy `.env.example` to `.env.local` and add a Deepgram API key as `VITE_DEEPGRAM_API_KEY`. Live audio drives River Delta only — Pulse and Fracture Map need topic and concept annotations that raw transcription can't produce, so try those in Scenarios mode.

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
  sources/          TokenSource interface, ScenarioSource, LiveAudioSource
  engine/           streamingInfluence, streamingTopics, streamingConcepts, alerts
  store/            Zustand store + types
  components/       layout, river-delta, pulse, fracture-map, shared
  viz/              d3-river, d3-stream, d3-fracture renderers + palettes
```

Stack: React 19, TypeScript, Vite, D3 v7, Tailwind CSS v4, Zustand, Framer Motion (UI transitions only), Deepgram SDK.

## How this was built

This project was built with an AI coding agent from a written spec. Both artifacts ship in the repo:

- [`PRD.md`](PRD.md) — the product requirements document
- [`meetingflow-claude-code-prompt.md`](meetingflow-claude-code-prompt.md) — the build prompt: file structure, build sequence, and conventions the agent followed

## Maintenance

Personal portfolio project, maintained on a best-effort basis. Issues and PRs are welcome but responses may be slow.

## License

MIT — see [LICENSE](LICENSE).
