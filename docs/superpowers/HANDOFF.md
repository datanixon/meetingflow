# Session Handoff — MeetingFlow LLM pivot

**Date:** 2026-06-14
**Repo:** `C:\Users\jnixo\meetingflow` (origin `github.com/datanixon/meetingflow`, private)
**Branch:** `main`, clean, synced with origin at `1fedc71` (Plan 8 merge).

## What this project became

Pivoted MeetingFlow from a "run live during a meeting" tool to a **transcript-file
analyzer**: drop a `.vtt/.srt/.txt/.md` transcript → it extracts meeting dynamics
and renders them in the three D3 lenses (River Delta / Pulse / Fracture).
Approved design spec: `docs/superpowers/specs/2026-06-13-file-intake-extraction-design.md`.

Hybrid extraction: River is full-quality heuristic; Pulse + Fracture are heuristic
offline (flagged `degraded`) or LLM-grade via a pluggable provider. Runs fully
offline with zero config; LLM is an opt-in upgrade (run `server/` + set
`VITE_EXTRACT_URL`).

## Roadmap and status — original 7-plan pivot is COMPLETE

- ✅ **Plan 1** — intake foundation (`src/intake/`: parsers, canonical `Utterance`, timing synth). Merged.
- ✅ **Plan 2** — offline extraction engine (`src/extraction/`: tokenizer, river/pulse/fracture heuristics, `HeuristicExtractor`). Merged.
- ✅ **Plan 3** — file source + app wiring (`FileSource`, `'file'` SourceMode, `TranscriptPicker`). Merged. App runs end-to-end offline.
- ✅ **Plan 4** — LLM extraction core (`ExtractionProvider`, `chunkUtterances`, `validateTokens`, `dedupeTokens`, `contextFromTokens`, async `extractWithProvider`, `MockProvider`). Merged.
- ✅ **Plan 5** — Claude extraction service (`server/`: `POST /api/extract`, `mapModelTokens`, `handleExtract`, `ClaudeProvider` via Anthropic SDK structured output, `createProvider` factory, Node HTTP entry). Merged. Pure pieces TDD'd; SDK/HTTP typecheck+smoke-gated.
  Plan: `docs/superpowers/plans/2026-06-14-claude-extraction-service.md`
- ✅ **Plan 6** — client wiring (`extractRemote`, async `buildFileResult`/`loadFile`/`TranscriptPicker`, Vite `/api` proxy, `VITE_EXTRACT_URL`, `Extracting…` state). Merged. Offline + remote Playwright-verified.
  Plan: `docs/superpowers/plans/2026-06-14-client-extraction-wiring.md`
- ✅ **Plan 7** — Trust UI: static overview view (+ Replay/Overview toggle), evidence drawer (click any flag → cited transcript lines in context), per-flag `degraded` "heuristic — no LLM" badge. Threads `Utterance[]` through `ExtractionResult` → store. Merged. Offline + remote Playwright-verified.
  Spec: `docs/superpowers/specs/2026-06-14-trust-ui-design.md`
  Plan: `docs/superpowers/plans/2026-06-14-trust-ui.md`

- ✅ **Plan 8** — Speaker review / alias (a Plan-7 deferral, not in the original
  roadmap). Pre-extraction review step: merge duplicate speaker labels, rename the
  canonical, exclude noise speakers, so River share + Fracture fragments run on
  clean identities. Pure `suggestAliases` + `normalizeUtterances` (`src/intake/`,
  TDD); the `NormalizationPlan` rides the `/api/extract` body so offline + remote
  normalize identically (server applies the shared helper). Atomic `loadFile` split
  into `parseFile → confirmExtraction → cancelReview` (review only when ≥2
  speakers). New `SpeakerReview` component. Merged. Offline + remote Playwright-verified.
  Spec: `docs/superpowers/specs/2026-06-14-speaker-review-design.md`
  Plan: `docs/superpowers/plans/2026-06-14-speaker-review.md`

## No planned work remaining

The 7-plan pivot + the Plan-8 enhancement are all merged. Possible future ideas
(no spec/plan): persisted speaker directory across files; phonetic alias matching
("Bob"/"Robert"); in-live-viz SVG evidence click targets; persisted alert history.
Each would start a fresh brainstorm → spec → plan → execute cycle.

## Workflow used (repeat it for any future plan)

Superpowers subagent-driven development. For NEW creative work: brainstorm →
write spec (`docs/superpowers/specs/`) → user approves → write plan
(`docs/superpowers/plans/`). Then per task: branch off `main` → dispatch a Sonnet
implementer (TDD for pure logic) → spec + code-quality review → fix loop. UI /
store / IO code is typecheck + Playwright-smoke gated (the repo has no jsdom/RTL
harness; vitest is node-env). Final whole-branch review →
`finishing-a-development-branch` (merge to local `main` + push). Reviewer findings
are each **evaluated, not blindly applied** — several were rejected with reasoning
(upstream guarantees, out-of-scope, YAGNI, server-owned response shape).

## Key contracts (must hold)

- Engine keys: river `token.speaker` ∈ participant ids; pulse `token.topic` ∈ a
  `Topic.label`; fracture `token.concept` ∈ a **registered** `Concept.label`
  (Fracture engine no-ops on unregistered). The orchestrator caps topics/concepts
  to 6 and filters tokens to surviving labels.
- LLM/provider tokens omit `degraded`; heuristic Pulse/Fracture set `degraded: true`.
  The "heuristic — no LLM" badge derives from `tokens.some(t => t.degraded)`.
- `mapModelTokens` fills `startSec`/`speaker` from the cited chunk utterance — the
  model never supplies timing; tokens citing out-of-chunk indices are dropped.
- `extractRemote` validates the envelope shape at the network trust boundary
  (`result.context` + `Array.isArray(tokens)` + `Array.isArray(utterances)`).
- `claude-opus-4-8` is the model id (verbatim, no date suffix); structured output
  via `client.messages.parse()` + `zodOutputFormat`; adaptive thinking.
- `ExtractionResult = { context; tokens; utterances }` — `utterances` (Plan 7)
  carries the raw transcript for the evidence drawer; both extractors populate it,
  so offline and remote paths are identical.

## Verify current state

```sh
npm test                 # 134 passing across 27 files
npx tsc -b               # exit 0
npm run typecheck:server # exit 0
npm run build            # exit 0

# Offline (zero config):
npm run dev              # File mode → load public/sample-meeting.txt → 3 lenses;
                         # toggle Overview → evidence drawer on flag click

# LLM-backed (server + client):
npm run server           # terminal 1 (MockProvider w/o key, Claude with one)
echo 'VITE_EXTRACT_URL=/api/extract' >> .env.local && npm run dev   # terminal 2
# (Git Bash mangles a leading-slash env value on the command line — use the
#  .env.local file, not `VITE_EXTRACT_URL=/api/extract npm run dev`.)
```

## Prompt to paste into the new session

> Continue the MeetingFlow project. Read `docs/superpowers/HANDOFF.md` for full
> context. The 7-plan LLM pivot plus the Plan-8 speaker-review enhancement are all
> complete and merged to `main` — there is no planned work outstanding. If I
> describe new work, treat it as a fresh feature: superpowers brainstorming → write
> a spec → (I approve) → writing-plans → subagent-driven execution (branch off
> `main`, Sonnet implementer per task with TDD for pure logic, spec + code-quality
> review per task, evaluate—don't blindly apply—reviewer findings, final
> whole-branch review, Playwright smoke for UI, then merge to local `main` and
> push). The "Key contracts" + "Verify current state" sections capture the
> invariants and commands.
