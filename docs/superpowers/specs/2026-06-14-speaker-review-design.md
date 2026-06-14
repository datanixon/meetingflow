# Speaker Review / Alias — Design (Plan 8)

**Date:** 2026-06-14
**Status:** Approved (design), pending implementation plan
**Parent specs:** `docs/superpowers/specs/2026-06-13-file-intake-extraction-design.md`
("Speaker normalization" + "Intake UI & states → Speaker review"), which
`docs/superpowers/specs/2026-06-14-trust-ui-design.md` explicitly deferred here.

## Motivation

Diarized transcripts often split one person across labels ("John" / "John Smith")
or include non-participant lines (a notetaker bot). Today the pipeline takes the
raw speaker strings verbatim: `parseTranscript` returns distinct speakers as-is
and `extractRiver` makes one participant per distinct `Utterance.speaker`. So
floor share, turn-taking, and Fracture speaker-fragments are computed on dirty
identities. This plan adds a review step — **before extraction** — to merge
duplicate labels, rename the canonical, and exclude noise speakers, so all three
lenses run on clean identities.

## Locked decisions (from brainstorming)

| Decision | Choice |
|---|---|
| Merge suggestions | **Auto-suggest + user confirms** — a heuristic pre-groups likely-same speakers; the user accepts/edits/rejects |
| When the review appears | **Only when ≥2 speakers** — single-speaker transcripts skip straight to extraction |
| Edit actions | **Merge + rename canonical + exclude** a speaker |
| Flow | Review runs **before extraction** (so exclusion happens before the expensive LLM call and identities are right from the start) |
| Server normalization | The client sends the **normalization plan** to the server (vs normalizing only client-side), so offline and remote produce identical results from the same shared `src/intake` helper |
| Testing | Pure helpers TDD'd; store flow / React component / server wiring typecheck + Playwright-smoke gated (no jsdom/RTL in the repo) |

## Architecture

### Flow split (the core change)

Today `loadFile` is atomic: `parse → extract → attach`. Split it into two store
actions:

1. **`parseFile(filename, content)`** — always local and instant. Runs
   `parseTranscript`; if the transcript has **≥2 speakers**, enters a *review*
   state holding the parsed transcript + the auto-suggested groups (no extraction
   yet). If it has **<2 speakers**, calls `confirmExtraction` immediately with the
   identity plan (no review UI).
2. **`confirmExtraction(plan)`** — applies the plan (`normalizeUtterances`), runs
   extraction (offline or remote) on the normalized utterances, and attaches the
   `FileSource`. Clears the review state.
3. **`cancelReview()`** — discards the pending transcript and review state (back
   to the empty File-mode placeholder).

`TranscriptPicker.onChange` calls `parseFile` instead of `loadFile`; its existing
`Extracting…` busy state covers the post-confirm extraction phase.

### Normalization plan

```ts
interface NormalizationPlan {
  canonicalOf: Record<string, string>;  // raw speaker label -> canonical display name
  excluded: string[];                    // raw speaker labels to drop entirely
}
```

The identity plan (`canonicalOf` maps each speaker to itself, `excluded: []`) is
used when there's nothing to review.

### Pure helpers (shared by client offline path + server)

Both live in `src/intake/` so the server (which already imports
`parseTranscript` from `../src/intake`) can reuse them:

- **`suggestAliases(speakers: string[]): SpeakerGroup[]`** — case-insensitive
  heuristic. Groups two speakers when they share a normalized first token, OR one
  label is a word-boundary substring of the other ("John" ⊂ "John Smith"). Each
  group's canonical defaults to its longest member. Speakers with no match are
  singleton groups. Deterministic and order-stable. `SpeakerGroup = { canonical:
  string; members: string[] }`.
- **`normalizeUtterances(utterances: Utterance[], plan: NormalizationPlan):
  Utterance[]`** — drops utterances whose speaker is in `excluded`, renames each
  remaining `speaker` to `plan.canonicalOf[speaker] ?? speaker`, and **re-indexes**
  the survivors `0..n-1`. Re-indexing keeps `evidence.sourceIndices` and River
  `target = river-${prev.index}` self-consistent with the array that the store
  retains for the evidence drawer.

### Data path (additive)

- **Offline:** `buildFileResult(filename, content, plan?)` → `parseTranscript` →
  `normalizeUtterances(_, plan)` (when a plan is given) → `HeuristicExtractor`.
- **Remote:** `extractRemote(filename, content, url, plan?)` sends
  `{ filename, content, normalization: plan }` in the POST body. The server's
  `handleExtract` accepts an optional `normalization` field and applies
  `normalizeUtterances` after `parseTranscript`, before `extractWithProvider`.
  The Plan-7 `utterances` returned in the result are the **normalized** ones, so
  the evidence drawer shows clean speaker labels with no extra work.

The server API change is purely additive: requests without `normalization` behave
exactly as today.

### UI

- **`SpeakerReview`** — rendered in the main viz area while the store is in the
  review state (extraction hasn't run, so there are no lenses to show). It lists
  the suggested groups; each row shows the merged raw labels, an editable
  canonical name, and an exclude toggle. Controls let the user merge two groups or
  split a member back out. A **Confirm & analyze** button calls
  `confirmExtraction(plan)`; a cancel/back affordance calls `cancelReview()`.
- Styling follows the existing `var(--shell-*)` + Tailwind conventions; no new
  overlay (the review occupies the viz area, like a step).

## Units & boundaries

- `src/intake/suggestAliases.ts` (+ test) — the grouping heuristic.
- `src/intake/normalizeUtterances.ts` (+ test) — rename / exclude / re-index.
- `src/intake/types.ts` — `NormalizationPlan`, `SpeakerGroup` types.
- `src/sources/buildFileResult.ts` — accept optional `plan`, apply offline.
- `src/sources/extractRemote.ts` — accept optional `plan`, send in the body.
- `server/extractHandler.ts` — accept optional `normalization`, apply after parse.
- `src/store/meetingStore.ts` / state — review state + `parseFile` /
  `confirmExtraction` / `cancelReview`; remove the old single-step `loadFile`.
- `src/components/shared/SpeakerReview.tsx` — the review UI.
- `src/components/shared/TranscriptPicker.tsx` — call `parseFile`.
- `src/app/App.tsx` — render `SpeakerReview` in the viz area when in review state.

## Testing

- **TDD (pure, node-env):** `suggestAliases` — prefix / substring / shared-first-
  token grouping, longest-canonical default, no false merges on unrelated names,
  order stability. `normalizeUtterances` — rename, exclude, re-index contiguity,
  and that a token's evidence index still resolves to the right line after
  re-indexing.
- **Typecheck + Playwright-smoke gated:** the store flow, `SpeakerReview`, and the
  server normalization. Smoke (offline + remote): load a transcript with a
  duplicate speaker and a bot line → review appears → merge the duplicate, rename
  the canonical, exclude the bot → **Confirm & analyze** → lenses render on the
  normalized speakers and the evidence drawer shows the clean labels. Confirm the
  remote path forwards the plan (`POST /api/extract` body includes
  `normalization`).

## Out of scope (v1)

- Persisting alias decisions across files / a saved speaker directory.
- Fuzzy phonetic matching ("Bob"/"Robert") beyond the substring/first-token
  heuristic — the user can still merge these manually in the review.
- Re-opening the review after extraction has started (re-pick the file to redo).
