# MeetingFlow

## Project Overview
Meeting-**transcript analyzer**: drop a `.vtt/.srt/.txt/.md` transcript → extract
meeting dynamics → render through three D3.js visual metaphors + a post-run
overview with click-to-evidence. Runs fully offline (zero config); an optional
`server/` extraction service upgrades Pulse/Fracture to LLM-grade.
- **River Delta**: Participation influence via swim lanes and contribution graphs
- **Pulse**: Topic allocation via streamgraph
- **Fracture Map**: Concept divergence via node fracture visualization

Pipeline: `file → src/intake (parse) → speaker review → src/extraction (tokens) →
FileSource → lenses + overview`. Three intake modes share one pipeline: **File**
(primary), **Scenarios** (demo), **Live Audio** (legacy, Deepgram, River-only).
The pivot from the original live-facilitation tool is documented in
`docs/superpowers/` (specs + plans) and `PRD.md`.

## Development Commands
- `npm run dev` — Start dev server
- `npm test` — Vitest (run once); `npm run test:watch` — watch
- `npm run build` — Production build (`tsc -b && vite build`)
- `npm run server` — Optional extraction service (`tsx server/index.ts`)
- `npm run typecheck:server` — Typecheck the `server/` tree
- `npm run preview` — Preview production build

## Tech Stack
- React 19 + TypeScript + Vite
- Tailwind CSS v4 (via @tailwindcss/vite plugin)
- D3.js v7 (renders inside React refs — React owns container, D3 owns SVG internals)
- Framer Motion (UI transitions only, not D3 visualizations)
- Zustand (single store, sliced by feature)

## Code Conventions
- D3 rendering functions live in `src/viz/d3-*.ts` — pure functions taking (svg, data, config)
- React viz components are thin wrappers: useRef + useEffect + d3.select(ref)
- Scenario data ported from HTML simulator files — do NOT reinvent
- Intake/extraction pure functions are TDD'd (vitest, node env); store/UI/IO code is
  typecheck + manual/Playwright-smoke gated (no jsdom/RTL harness in the repo)
- Every extracted token carries `evidence` (sourceIndices + quote); heuristic
  Pulse/Fracture tokens set `degraded: true` (drives the "heuristic — no LLM" badge)
- The optional backend reuses `src/intake` + `src/extraction` server-side, so
  offline and remote produce identical-shaped results

## Architecture
File structure and stack are in `PRD.md` (§9) and `README.md`. The original build
sequence is in `meetingflow-claude-code-prompt.md`; the transcript-pivot specs and
implementation plans are in `docs/superpowers/` (`HANDOFF.md` tracks status).
