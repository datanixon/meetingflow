# Session Handoff — MeetingFlow LLM pivot

**Date:** 2026-06-14
**Repo:** `C:\Users\jnixo\meetingflow` (origin `github.com/datanixon/meetingflow`, private)
**Branch:** `main`, clean, synced with origin at `aa91364`.

## What this project became

Pivoted MeetingFlow from a "run live during a meeting" tool to a **transcript-file
analyzer**: drop a `.vtt/.srt/.txt/.md` transcript → it extracts meeting dynamics
and renders them in the three existing D3 lenses (River Delta / Pulse / Fracture).
Approved design spec: `docs/superpowers/specs/2026-06-13-file-intake-extraction-design.md`.

Hybrid extraction: River is full-quality heuristic; Pulse + Fracture are heuristic
offline (flagged `degraded`) or LLM-grade via a pluggable provider. Runs fully
offline with zero config; LLM is an opt-in upgrade.

## Roadmap (6→7 plans) and status

- ✅ **Plan 1** — intake foundation (`src/intake/`: parsers, canonical `Utterance`, timing synth). Merged.
- ✅ **Plan 2** — offline extraction engine (`src/extraction/`: tokenizer, river/pulse/fracture heuristics, `HeuristicExtractor`). Merged.
- ✅ **Plan 3** — file source + app wiring (`FileSource`, `'file'` SourceMode, `TranscriptPicker`). Merged. **App runs end-to-end offline** (Playwright-smoke-verified: all 3 lenses render).
- ✅ **Plan 4** — LLM extraction core (`ExtractionProvider`, `chunkUtterances`, `validateTokens`, `dedupeTokens`, `contextFromTokens`, async `extractWithProvider`, `MockProvider`). Merged. Pure, 80 tests.
- ⏳ **Plan 5 — Claude extraction service. NOT STARTED. Execute next.**
  Plan file: `docs/superpowers/plans/2026-06-14-claude-extraction-service.md`
- 📝 **Plan 6** — client wiring (`extractRemote`, async `buildFileResult`/`loadFile`/`TranscriptPicker`, Vite `/api` proxy, `VITE_EXTRACT_URL`). Roadmap'd in Plan 5's tail; plan not yet written.
- 📝 **Plan 7** — Trust UI (static overview, evidence drawer click→quote, per-flag degraded badge, speaker-review/alias). Not yet written.

## Workflow used (repeat it for Plan 5)

Superpowers subagent-driven development. Per task: branch off `main` → dispatch
a Sonnet implementer (TDD) → spec-compliance review → code-quality review → fix
loop → next task. Final whole-branch review → `finishing-a-development-branch`
(merge to `main` locally + push). For verbatim-from-plan mechanical/type-only
tasks I verified directly (tests + `tsc`) instead of spending two review subagents.
Reviewer findings were each evaluated, not blindly applied — several were rejected
with reasoning (mock-only semantics, upstream guarantees, wrong-layer fixes).

## Carry-forward notes for Plan 5 + Plan 6

- `extractWithProvider` is **async** → in Plan 6, `buildFileResult`, the store
  `loadFile` action, and `TranscriptPicker`'s call all go async (await + try/catch).
- Engine key contracts (must hold): river `token.speaker` ∈ participant ids;
  pulse `token.topic` ∈ a `Topic.label`; fracture `token.concept` ∈ a **registered**
  `Concept.label` (Fracture engine no-ops on unregistered concepts). The
  orchestrator caps topics/concepts to 6 and filters tokens to surviving labels.
- LLM/provider tokens omit `degraded` (high quality); heuristic Pulse/Fracture set `degraded: true`.
- `claude-opus-4-8` is the model id (verbatim, no date suffix); structured output
  via `client.messages.parse()` + `zodOutputFormat`; adaptive thinking. Provider
  fills `startSec`/`speaker` from the chunk so the model can't hallucinate timing.
- New deps in Plan 5: `@anthropic-ai/sdk`, `zod`, `tsx` (dev). Server lives in
  `server/` with its own `server/tsconfig.json` (`npm run typecheck:server`).
  Vitest `include` broadens to `server/**/*.test.ts`.

## Verify current state

```sh
npm test          # 80 passing across 18 files
npx tsc -b        # exit 0
npm run dev       # File mode → load public/sample-meeting.txt → 3 lenses render
```

## Prompt to paste into the new session

> Continue the MeetingFlow LLM pivot. Read `docs/superpowers/HANDOFF.md` for full
> context, then execute Plan 5 (`docs/superpowers/plans/2026-06-14-claude-extraction-service.md`)
> using superpowers subagent-driven-development: branch off `main`, one Sonnet
> implementer per task with TDD, spec + code-quality review per task, evaluate
> (don't blindly apply) reviewer findings, final whole-branch review, then merge
> to local `main` and push. The plan is self-contained; the spec is at
> `docs/superpowers/specs/2026-06-13-file-intake-extraction-design.md`.
