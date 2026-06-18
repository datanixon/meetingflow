# River: honest "influence" in heuristic mode — Design

**Date:** 2026-06-18
**Status:** Approved (brainstorm), pending implementation plan
**Issue:** #4 — River "influence" is talk-time; "build" link is turn-adjacency
**Direction:** Honest relabel scoped to heuristic mode (not a new influence signal — that's issue #8 territory).

## Problem

In file mode, `extractRiver.ts` labels every speaker change a `build` targeting the immediately-preceding utterance (`target = river-{prev.index}`) — pure turn-adjacency dressed as "builds on". The viz tooltip ("→ builds on X", "no one built on this") and the tier-2 River legend ("builds on an earlier point", "others built on it") present this heuristic as real influence. (The floor-share engine is separate, already talk-time, and already honestly labeled "Floor share" in tier-1.) Scenarios, by contrast, carry hand-authored build/redirect targets that *are* meaningful.

## Goal

Heuristic-mode River says what it computed — turn-adjacency ("replied after") — and carries the same "heuristic — no LLM" badge as Pulse/Fracture. Scenario mode (authored builds) is unchanged. No new dependencies; consistent with the shipped honest-mode work.

## Non-goals
- A real content-based influence signal (similarity/LLM) — that's issue #8.
- Changing the floor-share engine or its labels (already honest).
- Changing the Overview grade logic (River is not part of the heuristic-suppression test, and floor share is a real measurement).
- Live mode (legacy, Deepgram) — left as-is.

## The heuristic signal

`extractRiver.ts` sets `degraded: true` on every emitted river token. Scenario river tokens (from `ScenarioSource`) stay undegraded. `degraded` is currently never set or read for river tokens (only pulse via `extractTopics`, fracture via `extractConcepts`), so adopting it as the signal is safe. UI reads `riverTokens.some(t => t.degraded)`.

Verify during planning: `src/sources/buildFileResult.ts` / `extractRemote.ts` insight logic — marking river degraded should not change unrelated copy in a surprising way (the remote/LLM path builds its own result; offline river being flagged heuristic is correct).

## Surfaces to relabel (all gated on heuristic)

### 1. Node tooltip — extract to a pure, tested helper
New `src/viz/riverTooltip.ts`:
```ts
export interface RiverTooltipInput {
  speakerName: string;
  label: string;
  type: 'new' | 'build' | 'redirect';
  targetName?: string;   // resolved name of the build target, if any
  orphaned: boolean;
  heuristic: boolean;    // token.degraded
}
export function riverNodeTooltip(i: RiverTooltipInput): string;
```
Behavior:
- `build` → heuristic `↳ replied after {targetName ?? '?'}` · authored `→ builds on {targetName ?? '?'}`
- `redirect` → `↺ redirect` (both)
- `new` → `● new point` (both)
- orphan suffix → heuristic ` (no one replied after)` · authored ` (no one built on this)` · else ``
- Returns `` `{speakerName}: "{label}" {info}{orphanSuffix}` ``

`d3-river.ts` replaces its inline tooltip string with `riverNodeTooltip({ ..., heuristic: !!tok.degraded })`, resolving `targetName` from the existing `tokenById`/`pMap` lookups.

### 2. Legend variant
Add `riverLegendHeuristic: LegendEntry[]` to `lensLegends.tsx` — same glyphs as `riverLegend`, reworded labels:
- "a contribution" (same)
- "others replied after it (bigger ring = more)"
- "ignored — no one replied after"
- "replied after an earlier point"
- "redirect — changes direction" (same)
- "each row is one speaker" (same)

### 3. Badge + variant selection in the sidebar
`LegendKey` gains an optional `badge?: ReactNode` rendered beside its title. `RiverDeltaSidebar`:
```ts
const heuristic = useMeetingStore(s => s.riverTokens.some(t => t.degraded));
```
- legend entries = `heuristic ? riverLegendHeuristic : riverLegend`
- pass `badge={heuristic ? <DegradedBadge /> : undefined}` to the `LegendKey`.
The badge sits on the "How to read this" (connection) header — NOT on the "Total vs. 2-min share" floor-share bars, which are a real measurement.

## Components & files
- **Modify** `src/extraction/extractRiver.ts` (+ `extractRiver.test.ts`) — set `degraded: true`.
- **Create** `src/viz/riverTooltip.ts` (+ `riverTooltip.test.ts`) — pure tooltip text.
- **Modify** `src/viz/d3-river.ts` — use `riverNodeTooltip`.
- **Modify** `src/components/shared/lensLegends.tsx` — add `riverLegendHeuristic`.
- **Modify** `src/components/shared/LegendKey.tsx` — optional `badge` slot.
- **Modify** `src/components/river-delta/RiverDeltaSidebar.tsx` — heuristic selection + badge.

## Testing
- **Unit (TDD):**
  - `extractRiver`: emitted tokens carry `degraded: true` (extend existing test file).
  - `riverNodeTooltip`: build/redirect/new wording in both heuristic and authored modes; orphan suffix in both; `targetName` fallback `'?'`.
- **Build:** `npm run build` clean.
- **Smoke:** File mode (`public/sample-meeting.txt`) → River hover says "replied after"/"no one replied after"; sidebar shows the "heuristic — no LLM" badge on the legend; legend reads the heuristic variant. Scenario mode (e.g. "The Usual Suspects") → hover says "builds on"; no badge; legend reads the authored variant.

## Edge cases
- `build` token with no `target` (shouldn't occur in file mode) → `targetName` undefined → "`?`".
- A scenario that happens to be River-only is still undegraded (authored) → authored wording. Correct.
- `LegendKey` `badge` is optional; Pulse/Fracture keep passing none (their badges stay on their data headers).
