# Trust UI — Design (Plan 7)

**Date:** 2026-06-14
**Status:** Approved (design), pending implementation plan
**Parent spec:** `docs/superpowers/specs/2026-06-13-file-intake-extraction-design.md` (the "Static overview", "Intake UI & states → Evidence affordance / Degraded badge" portions)

## Motivation

File mode now extracts flags (floor dominance, topic fixation, concept
divergence) either offline-heuristic or LLM-grade (Plan 6). For those flags to be
*trustworthy* a user must be able to (1) see a final summary across all three
lenses, (2) inspect the source transcript evidence behind any flag, and (3) know
when a flag came from the degraded offline heuristic rather than the LLM. This
plan builds those three trust affordances.

## Scope (decomposition)

The parent spec's "Trust/Intake UI" bundle has four features. This plan takes the
cohesive, mostly-data-ready **trust-display cluster**:

- **In scope (Plan 7):** static overview, evidence drawer, degraded badge.
- **Deferred (Plan 8):** speaker-review / alias editing — it breaks the atomic
  `load → extract → render` flow and requires re-extraction, so it is independent
  of the display cluster and gets its own plan.

## Locked decisions (from brainstorming)

| Decision | Choice |
|---|---|
| Plan scope | Trust-display cluster; speaker-review deferred to Plan 8 |
| Evidence drawer depth | **Full transcript context** — thread `Utterance[]` through so the drawer shows each cited line in its surrounding transcript, quote highlighted |
| Overview entry | **Replay ↔ Overview toggle in the controls row** (replay default) |
| Degraded badge placement | Overview Pulse/Fracture sections + live sidebar `PulseLegend`/`AlignmentMeter` headers |
| Evidence trigger | Overview flag rows (primary); live sidebar analytic rows also open the drawer. In-viz SVG click targets are out of scope. |
| UI testing | Pure helpers TDD'd; React components typecheck + Playwright-smoke gated (repo has no jsdom/RTL setup; vitest is node-env) — consistent with Plans 3/6 |

## Architecture

### A. Data foundation — thread `Utterance[]` end-to-end

The store currently never retains the raw transcript; the evidence drawer needs
it to show cited lines in context.

- Add `utterances: Utterance[]` to `ExtractionResult` (`src/extraction/types.ts`).
- Both producers populate it from `parsed.utterances`:
  - `HeuristicExtractor.extract(parsed)` (offline path)
  - `extractWithProvider(parsed, provider)` (remote path)
- Because the server's `handleExtract` returns an `ExtractionResult`, the
  `/api/extract` JSON now carries `utterances` automatically; `extractRemote`
  passes the field through untouched (no special handling).
- `meetingStore.loadFile` already holds the `ExtractionResult`, so it sets a new
  store field `utterances: Utterance[]` directly. No `TokenSource`/`FileSource`
  contract change; scenario sources simply leave it `[]`.

### B. Evidence drawer

The app has no overlay/modal/drawer component today; this is the first.

- New `EvidenceDrawer` component: fixed right-side panel + dimmed backdrop,
  framer-motion slide-in, closes on backdrop click or `Esc`.
- New store state `evidenceFor: StreamToken | null` + an action to set/clear it.
  Clicking any flag row sets it to that row's representative token.
- Drawer body renders the full transcript from `store.utterances` as lines,
  auto-scrolls to the cited `evidence.sourceIndices`, highlights those lines, and
  pins a header summarising the flag (kind + quote). A token with no `evidence`
  (or empty `utterances`) shows a graceful "no source lines" state.

### C. Static overview

- New `OverviewView` component, rendered in the main viz area when
  `viewMode === 'overview'`. Three sections from existing calculator state:
  - **River** — floor-share leaderboard from `participation.totalShare` (sorted),
    plus an imbalance verdict string derived from `participation.imbalance` /
    `dominantSpeaker`.
  - **Pulse** — topic-allocation bars from `topicState.shares` (+ `durations`),
    plus a fixation flag derived from `driftScore` / `dominantTopic`.
  - **Fracture** — alignment score from `conceptsState.alignmentScore`, plus an
    unresolved-fractures list from `conceptsState.snapshots` (fractured state).
- Each row is an evidence trigger: clicking opens the drawer with that row's
  representative token (e.g. a fractured concept → its fracture token; a topic →
  a representative pulse token for that topic; the dominant speaker → a
  representative river token). A small pure helper resolves "row → representative
  token" from the store's token buffers.
- New store `viewMode: 'replay' | 'overview'` (default `replay`) + setter; a
  two-state **Replay | Overview toggle** in the controls row. Replay keeps the
  current 3-lens streaming view.

### D. Degraded badge

- Derive booleans from the store buffers: `pulseTokens.some(t => t.degraded)` and
  `fractureTokens.some(t => t.degraded)`.
- Render a "heuristic — no LLM" badge on: the overview's Pulse and Fracture
  sections, and the live sidebar `PulseLegend` and `AlignmentMeter` headers.
  River is always full-quality heuristic, so it carries no degraded badge.

## Units & boundaries

- `src/extraction/types.ts` — `ExtractionResult` gains `utterances`.
- `src/extraction/HeuristicExtractor.ts`, `src/extraction/extractWithProvider.ts`
  — populate `utterances`.
- `src/store/meetingStore.ts` / `types.ts` — `utterances`, `viewMode`,
  `evidenceFor` state + setters; `loadFile` sets `utterances`.
- `src/overview/` (new) — pure derivation helpers: leaderboard sort, imbalance /
  fixation verdict strings, `evidenceLines(utterances, sourceIndices)`,
  `representativeToken(row, tokens)`. TDD'd.
- `src/components/overview/OverviewView.tsx` (new) — composes the three sections.
- `src/components/shared/EvidenceDrawer.tsx` (new) — the overlay.
- `src/components/shared/DegradedBadge.tsx` (new) — the badge.
- Controls row (in `src/app/App.tsx`) — the Replay/Overview toggle.
- `src/components/pulse/PulseLegend.tsx`, `.../fracture-map/AlignmentMeter.tsx`,
  and the overview sections — consume `DegradedBadge` and open the drawer.

## Testing

- **TDD (pure, node-env vitest):** extractors include `utterances`;
  `evidenceLines` mapping; overview derivations (leaderboard ordering, verdict
  strings, `representativeToken`); degraded derive.
- **Typecheck + Playwright-smoke gated (React UI):** `OverviewView`,
  `EvidenceDrawer`, the toggle, `DegradedBadge`. Smoke (offline + the Plan-6
  remote path): load a transcript → toggle **Overview** → all three sections
  render → click a flag row → drawer shows the highlighted cited transcript
  line(s) → confirm the degraded badge appears on Pulse/Fracture in offline mode.

## Styling

Follow existing conventions: `var(--shell-*)` custom props + Tailwind utilities,
framer-motion for the drawer slide (as used by `Sidebar`/`Toast`). The badge and
overview reuse the per-lens palette colors (`riverPalette`/`pulsePalette`/
`fracturePalette`).

## Out of scope (v1 of Trust UI)

- Speaker-review / alias editing (Plan 8).
- Clickable evidence targets inside the live D3 SVG viz (overview + sidebar rows
  are the triggers).
- Persisted alert history panel (alerts remain transient toasts).
